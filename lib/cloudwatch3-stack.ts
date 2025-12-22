import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as logs from 'aws-cdk-lib/aws-logs';

export interface CloudWatch3StackProps extends cdk.StackProps {
  readonly ec2InstanceIds: string[];
}

/**
 * L3 construct for regional monitoring
 */
export class RegionalMonitoring extends Construct {
  constructor(scope: Construct, id: string, ec2InstanceIds: string[]) {
    super(scope, id);

    const region = cdk.Stack.of(this).region;

    // Log group
    new logs.LogGroup(this, 'AppLogs', {
      logGroupName: `/aws/application/app-${region}`,
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // EC2 CPU alarms for each instance
    ec2InstanceIds.forEach((instanceId, idx) => {
      const ec2CpuMetric = new cloudwatch.Metric({
        namespace: 'AWS/EC2',
        metricName: 'CPUUtilization',
        dimensionsMap: { InstanceId: instanceId },
        statistic: 'Average',
        period: cdk.Duration.minutes(5),
      });

      new cloudwatch.Alarm(this, `EC2HighCPU-${idx}`, {
        alarmName: `EC2-HighCPU-${instanceId}-${region}`,
        metric: ec2CpuMetric,
        threshold: 80,
        evaluationPeriods: 2,
        alarmDescription: `EC2 CPU usage > 80% for ${instanceId}`,
      });
    });

    // Lambda errors
    const lambdaErrors = new cloudwatch.Metric({
      namespace: 'AWS/Lambda',
      metricName: 'Errors',
      statistic: 'Sum',
      period: cdk.Duration.minutes(5),
    });

    new cloudwatch.Alarm(this, 'LambdaErrorsAlarm', {
      alarmName: `Lambda-Errors-${region}`,
      metric: lambdaErrors,
      threshold: 1,
      evaluationPeriods: 1,
      alarmDescription: 'Lambda errors detected',
    });

    // RDS CPU alarms
    const rdsCpu = new cloudwatch.Metric({
      namespace: 'AWS/RDS',
      metricName: 'CPUUtilization',
      statistic: 'Average',
      period: cdk.Duration.minutes(5),
    });

    new cloudwatch.Alarm(this, 'RDSHighCPU', {
      alarmName: `RDS-HighCPU-${region}`,
      metric: rdsCpu,
      threshold: 75,
      evaluationPeriods: 2,
      alarmDescription: 'RDS CPU usage > 75%',
    });

    // Dashboard
    new cloudwatch.Dashboard(this, 'MainDashboard', {
      dashboardName: `infra-dashboard-${region}`,
      widgets: [
        [
          new cloudwatch.GraphWidget({
            title: 'EC2 CPU Utilization',
            left: ec2InstanceIds.map(
              id =>
                new cloudwatch.Metric({
                  namespace: 'AWS/EC2',
                  metricName: 'CPUUtilization',
                  dimensionsMap: { InstanceId: id },
                  statistic: 'Average',
                  period: cdk.Duration.minutes(5),
                })
            ),
            width: 24,
          }),
        ],
        [
          new cloudwatch.GraphWidget({
            title: 'Lambda Errors',
            left: [lambdaErrors],
            width: 12,
          }),
          new cloudwatch.GraphWidget({
            title: 'RDS CPU Utilization',
            left: [rdsCpu],
            width: 12,
          }),
        ],
      ],
    });
  }
}

/**
 * Stack
 */
export class CloudWatch3Stack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: CloudWatch3StackProps) {
    super(scope, id, props);

    new RegionalMonitoring(this, 'RegionalMonitoring', props.ec2InstanceIds);
  }
}
